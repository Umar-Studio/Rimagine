using Microsoft.Extensions.Caching.Memory;
using Rimagine.Models.Entities;
using Rimagine.Models.Enums;

namespace Rimagine.Repositories
{
    public class CachedProductRepository : IProductRepository
    {
        private const string AllProductsKey = "products:all";

        private readonly IProductRepository _inner;  
        private readonly IMemoryCache _cache;
        private readonly ILogger<CachedProductRepository> _logger;

        public CachedProductRepository(
            IProductRepository inner,
            IMemoryCache cache,
            ILogger<CachedProductRepository> logger)
        {
            _inner = inner;
            _cache = cache;
            _logger = logger;
        }

        public async Task<IEnumerable<Product>> GetAllAsync(ProductCategory? category = null, bool onlyActive = false)
        {
            var all = await GetAllCachedAsync();

            IEnumerable<Product> result = all;
            if (category.HasValue)
            {
                result = result.Where(p => p.Category == category.Value);
            }
            if (onlyActive)
            {
                result = result.Where(p => p.IsActive);
            }

            return result.ToList();
        }

        private async Task<List<Product>> GetAllCachedAsync()
        {
            if (_cache.TryGetValue(AllProductsKey, out List<Product>? cached) && cached != null)
            {
                _logger.LogInformation("Products: served from MEMORY CACHE");
                return cached;
            }

            _logger.LogInformation("Products: cache miss, loading from DATABASE");
            var products = (await _inner.GetAllAsync()).ToList();

            var options = new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5), 
                SlidingExpiration = TimeSpan.FromMinutes(2)
            };
            _cache.Set(AllProductsKey, products, options);

            return products;
        }

        public Task<Product?> GetByIdAsync(int id)
        {
            return _inner.GetByIdAsync(id);
        }

        public async Task<int> InsertAsync(Product product)
        {
            var id = await _inner.InsertAsync(product);
            Invalidate();
            return id;
        }

        public async Task<bool> UpdateAsync(Product product)
        {
            var updated = await _inner.UpdateAsync(product);
            Invalidate();
            return updated;
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var deleted = await _inner.DeleteAsync(id);
            Invalidate();
            return deleted;
        }

        public async Task<bool> SetActiveAsync(int id, bool isActive)
        {
            var changed = await _inner.SetActiveAsync(id, isActive);
            Invalidate();
            return changed;
        }

        private void Invalidate()
        {
            _cache.Remove(AllProductsKey);
            _logger.LogInformation("Products: cache CLEARED (data changed)");
        }
    }
}