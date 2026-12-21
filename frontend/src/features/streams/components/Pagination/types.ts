export type PaginationProps = {
  currentPage: number;
  totalPages: number;
  totalStreams: number;
  onPageChange: (page: number) => void;
};
