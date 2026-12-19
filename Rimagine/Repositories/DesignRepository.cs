using Dapper;
using Rimagine.Data;
using Rimagine.Models.Entities;

namespace Rimagine.Repositories
{
    public class DesignRepository : IDesignRepository
    {
        private const string ListColumns =
            "Id, ShareToken, CustomerLabel, CarImagePath, CarFacing, ResultImagePath, PolishedImagePath, PolishAccepted, PolishCount, CreatedAt, UpdatedAt";

        private const string AllColumns =
            "Id, ShareToken, CustomerLabel, CarImagePath, CarFacing, LayoutJson, ResultImagePath, PolishedImagePath, PolishAccepted, PolishCount, CreatedAt, UpdatedAt";

        private readonly IDbConnectionFactory _db;

        public DesignRepository(IDbConnectionFactory db)
        {
            _db = db;
        }

        public async Task<IEnumerable<Design>> GetAllAsync()
        {
            var sql = $"SELECT {ListColumns} FROM Designs ORDER BY CreatedAt DESC";

            using var connection = _db.CreateConnection();
            return await connection.QueryAsync<Design>(sql);
        }

        public async Task<Design?> GetByIdAsync(int id)
        {
            var sql = $"SELECT {AllColumns} FROM Designs WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            return await connection.QuerySingleOrDefaultAsync<Design>(sql, new { Id = id });
        }

        public async Task<int> InsertAsync(Design design)
        {
            const string sql = @"
                INSERT INTO Designs (ShareToken, CustomerLabel, CarImagePath, CarFacing)
                VALUES (@ShareToken, @CustomerLabel, @CarImagePath, @CarFacing);
                SELECT CAST(SCOPE_IDENTITY() AS INT);";

            using var connection = _db.CreateConnection();
            return await connection.ExecuteScalarAsync<int>(sql, design);
        }
        public async Task<bool> UpdateLayoutAsync(int id, string layoutJson)
        {
            const string sql = @"
                UPDATE Designs
                SET LayoutJson = @LayoutJson, UpdatedAt = SYSUTCDATETIME()
                WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            var rows = await connection.ExecuteAsync(sql, new { Id = id, LayoutJson = layoutJson });
            return rows > 0;
        }
        public async Task<bool> UpdateResultImageAsync(int id, string resultImagePath)
        {
            const string sql = @"
                UPDATE Designs
                SET ResultImagePath = @ResultImagePath, UpdatedAt = SYSUTCDATETIME()
                WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            var rows = await connection.ExecuteAsync(sql, new { Id = id, ResultImagePath = resultImagePath });
            return rows > 0;
        }
        public async Task<bool> DeleteAsync(int id)
        {
            const string sql = "DELETE FROM Designs WHERE Id = @Id";

            using var connection = _db.CreateConnection();
            var rows = await connection.ExecuteAsync(sql, new { Id = id });
            return rows > 0;
        }
        public async Task<Design?> GetByTokenAsync(string token)
        {
            var sql = $"SELECT {AllColumns} FROM Designs WHERE ShareToken = @Token";

            var parameter = new DbString { Value = token, IsFixedLength = true, Length = 12, IsAnsi = true };

            using var connection = _db.CreateConnection();
            return await connection.QuerySingleOrDefaultAsync<Design>(sql, new { Token = parameter });
        }
    }
}