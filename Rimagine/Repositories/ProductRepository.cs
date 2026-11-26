using Dapper;
using Rimagine.Data;
using Rimagine.Models.Entities;
using Rimagine.Models.Enums;

namespace Rimagine.Repositories
{
    public class ProductRepository : IProductRepository
    {
        private const string Columns =
            "Id, Name, Category, Price, Description, ImagePath, WrapColorHex, TintPercent, IsActive, CreatedAt";

        private readonly IDbConnectionFactory _db;

        public ProductRepository(IDbConnectionFactory db)
        {
            _db = db;
        }

        public async Task<IEnumerable<Product>> GetAllAsync(ProductCategory? category = null, bool onlyActive = false)
        {
            var sql = $"SELECT {Columns} FROM Products WHERE 1 = 1";

            if (category.HasValue)
            {
                sql += " AND Category = @Category";
            }
            if (onlyActive)
            {
                sql += " AND IsActive = 1";
            }
            sql += " ORDER BY CreatedAt DESC";

            using var connection = _db.CreateConnection();
            return await connection.QueryAsync<Product>(sql, new { Category = category });
        }

        public async Task<Product?> GetByIdAsync(int id)
        {
            var sql = $"SELECT {Columns} FROM Products WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            return await connection.QuerySingleOrDefaultAsync<Product>(sql, new { Id = id });
        }

        public async Task<int> InsertAsync(Product product)
        {
            const string sql = @"
                INSERT INTO Products (Name, Category, Price, Description, ImagePath, WrapColorHex, TintPercent, IsActive)
                VALUES (@Name, @Category, @Price, @Description, @ImagePath, @WrapColorHex, @TintPercent, @IsActive);
                SELECT CAST(SCOPE_IDENTITY() AS INT);";

            using var connection = _db.CreateConnection();
            return await connection.ExecuteScalarAsync<int>(sql, product);
        }

        public async Task<bool> UpdateAsync(Product product)
        {
            const string sql = @"
                UPDATE Products
                SET Name = @Name, Category = @Category, Price = @Price, Description = @Description,
                    ImagePath = @ImagePath, WrapColorHex = @WrapColorHex, TintPercent = @TintPercent,
                    IsActive = @IsActive
                WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            var rows = await connection.ExecuteAsync(sql, product);
            return rows > 0;
        }

        public async Task<bool> DeleteAsync(int id)
        {
            const string sql = "DELETE FROM Products WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            var rows = await connection.ExecuteAsync(sql, new { Id = id });
            return rows > 0;
        }

        public async Task<bool> SetActiveAsync(int id, bool isActive)
        {
            const string sql = "UPDATE Products SET IsActive = @IsActive WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            var rows = await connection.ExecuteAsync(sql, new { Id = id, IsActive = isActive });
            return rows > 0;
        }
    }
}
