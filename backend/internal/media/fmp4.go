package media

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
)

const (
	maxMP4BoxSize  = 16 << 20
	maxMP4UnitSize = 32 << 20
)

// Unit is one complete fragmented MP4 unit suitable for a binary transport frame.
type Unit struct {
	Initialization bool
	Keyframe       bool
	Data           []byte
}

// ReadFMP4 reads top-level MP4 boxes and emits an init segment followed by complete
// moof/mdat media fragments. It does not treat reader boundaries as media boundaries.
func ReadFMP4(reader io.Reader, emit func(Unit) error) error {
	var initData []byte
	var prefix []byte
	var fragment []byte
	initHasMoov := false
	initHasFTYP := false
	initSent := false
	inFragment := false
	mediaCount := 0

	for {
		box, kind, err := readBox(reader)
		if errors.Is(err, io.EOF) {
			if inFragment {
				return fmt.Errorf("incomplete fragmented MP4 media unit")
			}
			if !initSent || mediaCount == 0 {
				return fmt.Errorf("FFmpeg output did not contain an initialization segment and media")
			}
			return nil
		}
		if err != nil {
			return fmt.Errorf("read fragmented MP4 box: %w", err)
		}

		if !initSent {
			if kind == "moof" {
				if !initHasFTYP || !initHasMoov {
					return fmt.Errorf("fragmented MP4 output has no valid initialization segment")
				}
				if err := emit(Unit{Initialization: true, Data: initData}); err != nil {
					return err
				}
				initSent = true
				fragment, err = appendBounded(prefix, box)
				if err != nil {
					return err
				}
				inFragment = true
				continue
			}
			if !initHasMoov || kind == "moov" {
				initData, err = appendBounded(initData, box)
				if err != nil {
					return err
				}
				if kind == "moov" {
					initHasMoov = true
				}
				if kind == "ftyp" {
					initHasFTYP = true
				}
			} else {
				prefix, err = appendBounded(prefix, box)
				if err != nil {
					return err
				}
			}
			continue
		}

		if kind == "moov" {
			return fmt.Errorf("FFmpeg changed MP4 initialization during a session")
		}
		if kind == "moof" {
			if inFragment {
				return fmt.Errorf("fragmented MP4 output has consecutive movie fragments")
			}
			fragment = append(prefix[:0], prefix...)
			fragment, err = appendBounded(fragment, box)
			if err != nil {
				return err
			}
			prefix = prefix[:0]
			inFragment = true
			continue
		}
		if kind == "mdat" {
			if !inFragment {
				return fmt.Errorf("fragmented MP4 media data has no movie fragment")
			}
			fragment, err = appendBounded(fragment, box)
			if err != nil {
				return err
			}
			if err := emit(Unit{Data: fragment}); err != nil {
				return err
			}
			fragment = nil
			inFragment = false
			mediaCount++
			continue
		}
		if inFragment {
			fragment, err = appendBounded(fragment, box)
		} else {
			prefix, err = appendBounded(prefix, box)
		}
		if err != nil {
			return err
		}
	}
}

func readBox(reader io.Reader) ([]byte, string, error) {
	header := make([]byte, 8)
	if _, err := io.ReadFull(reader, header); err != nil {
		return nil, "", err
	}
	size := uint64(binary.BigEndian.Uint32(header[:4]))
	headerSize := uint64(8)
	if size == 1 {
		extended := make([]byte, 8)
		if _, err := io.ReadFull(reader, extended); err != nil {
			return nil, "", err
		}
		size = binary.BigEndian.Uint64(extended)
		header = append(header, extended...)
		headerSize = 16
	}
	if size == 0 || size < headerSize || size > maxMP4BoxSize {
		return nil, "", fmt.Errorf("invalid or oversized MP4 box")
	}
	box := make([]byte, int(size))
	copy(box, header)
	if _, err := io.ReadFull(reader, box[len(header):]); err != nil {
		return nil, "", err
	}
	return box, string(header[4:8]), nil
}

func appendBounded(dst, data []byte) ([]byte, error) {
	if len(dst)+len(data) > maxMP4UnitSize {
		return nil, fmt.Errorf("fragmented MP4 unit exceeds the configured size limit")
	}
	return append(dst, data...), nil
}
