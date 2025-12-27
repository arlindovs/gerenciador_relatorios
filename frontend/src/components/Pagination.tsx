import React from 'react';

interface PaginationProps {
    currentPage: number;
    totalItems: number;
    pageSize: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
    pageSizeOptions?: number[];
}

const Pagination: React.FC<PaginationProps> = ({
    currentPage,
    totalItems,
    pageSize,
    onPageChange,
    onPageSizeChange,
    pageSizeOptions = [5, 10, 15, 20, 30, 40, 50, 100, 150],
}) => {
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalItems);

    const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        onPageSizeChange(Number(e.target.value));
        onPageChange(1); // Reset to first page
    };

    const handlePrevious = () => {
        if (currentPage > 1) {
            onPageChange(currentPage - 1);
        }
    };

    const handleNext = () => {
        if (currentPage < totalPages) {
            onPageChange(currentPage + 1);
        }
    };

    return (
        <div className="pagination">
            <div className="pagination-info">
                Exibindo <strong>{startItem}</strong> - <strong>{endItem}</strong> de <strong>{totalItems}</strong> itens
            </div>

            <div className="pagination-controls">
                <button
                    className="pagination-btn"
                    onClick={handlePrevious}
                    disabled={currentPage <= 1}
                    title="Página anterior"
                >
                    ←
                </button>

                <span className="pagination-page-info">
                    Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong>
                </span>

                <button
                    className="pagination-btn"
                    onClick={handleNext}
                    disabled={currentPage >= totalPages}
                    title="Próxima página"
                >
                    →
                </button>
            </div>

            <div className="page-size-selector">
                <label>Itens por página:</label>
                <select
                    className="page-size-select"
                    value={pageSize}
                    onChange={handlePageSizeChange}
                >
                    {pageSizeOptions.map((size) => (
                        <option key={size} value={size}>
                            {size}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
};

export default Pagination;
