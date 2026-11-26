using Rimagine.Models.Entities;
using Rimagine.Models.Enums;

namespace Rimagine.Repositories
{
    public interface IProductRepository
    {
        Task<IEnumerable<Product>> GetAllAsync(ProductCategory? category = null, bool onlyActive = false);
        Task<Product?> GetByIdAsync(int id);
        Task<int> InsertAsync(Product product);
        Task<bool> UpdateAsync(Product product);
        Task<bool> DeleteAsync(int id);
        Task<bool> SetActiveAsync(int id, bool isActive);
    }
}
