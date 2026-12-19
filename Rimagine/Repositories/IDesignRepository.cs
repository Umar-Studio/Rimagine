using Rimagine.Models.Entities;

namespace Rimagine.Repositories
{
    public interface IDesignRepository
    {
        Task<IEnumerable<Design>> GetAllAsync();
        Task<Design?> GetByIdAsync(int id);
        Task<int> InsertAsync(Design design);
        Task<bool> UpdateLayoutAsync(int id, string layoutJson);
        Task<bool> UpdateResultImageAsync(int id, string resultImagePath);
        Task<Design?> GetByTokenAsync(string token);
        Task<bool> DeleteAsync(int id);
    }
}