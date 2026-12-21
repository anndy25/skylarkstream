package media

import (
	"bytes"
	"encoding/binary"
	"io"
	"testing"
)

type shortReader struct {
	data []byte
	step int
}

func (r *shortReader) Read(dst []byte) (int, error) {
	if len(r.data) == 0 {
		return 0, io.EOF
	}
	if len(dst) > r.step {
		dst = dst[:r.step]
	}
	n := copy(dst, r.data)
	r.data = r.data[n:]
	return n, nil
}

func TestReadFMP4UsesBoxBoundaries(t *testing.T) {
	init := append(makeBox("ftyp", []byte("isom")), makeBox("moov", []byte("init"))...)
	fragment := append(makeBox("moof", []byte("meta")), makeBox("mdat", []byte("frame"))...)
	input := append(append([]byte(nil), init...), fragment...)
	var got []Unit
	err := ReadFMP4(&shortReader{data: input, step: 3}, func(unit Unit) error {
		got = append(got, unit)
		return nil
	})
	if err != nil {
		t.Fatalf("ReadFMP4() error = %v", err)
	}
	if len(got) != 2 {
		t.Fatalf("ReadFMP4() emitted %d units, want 2", len(got))
	}
	if !got[0].Initialization || !bytes.Equal(got[0].Data, init) {
		t.Fatal("first unit was not the complete initialization segment")
	}
	if got[1].Initialization || !bytes.Equal(got[1].Data, fragment) {
		t.Fatal("second unit was not the complete media fragment")
	}
}

func TestReadFMP4RejectsIncompleteFragment(t *testing.T) {
	input := append(makeBox("ftyp", nil), makeBox("moov", nil)...)
	input = append(input, makeBox("moof", nil)...)
	var emitted int
	err := ReadFMP4(bytes.NewReader(input), func(Unit) error {
		emitted++
		return nil
	})
	if err == nil {
		t.Fatal("ReadFMP4() accepted a fragment without mdat")
	}
	if emitted != 1 {
		t.Fatalf("emitted %d units before incomplete fragment, want init only", emitted)
	}
}

func makeBox(kind string, payload []byte) []byte {
	box := make([]byte, 8+len(payload))
	binary.BigEndian.PutUint32(box[:4], uint32(len(box)))
	copy(box[4:8], kind)
	copy(box[8:], payload)
	return box
}
