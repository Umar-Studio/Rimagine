using Rimagine.Models.Entities;
using Rimagine.Models;
using Rimagine.Models.Enums;
using Rimagine.Repositories;

using System.Text.RegularExpressions;

namespace Rimagine.Services
{
    public interface IProductService
    {
        Task<IEnumerable<Product>> GetAllAsync(ProductCategory? category = null, bool onlyActive = false);
        Task<Product?> GetByIdAsync(int id);
        Task<OperationResult> AddAsync(Product product, IFormFile? image = null);
        Task<OperationResult> UpdateAsync(Product product, IFormFile? image = null);
        Task<bool> DeleteAsync(int id);
        Task<bool> SetActiveAsync(int id, bool isActive);
    }

    public class ProductService : IProductService
    {
        private static readonly byte[] AllowedTintPercents = { 5, 20, 35, 50 };
        private static readonly Regex HexColor = new("^#[0-9A-Fa-f]{6}$");

        private readonly IProductRepository _repository;
        private readonly IFileService _fileService;

        public ProductService(IProductRepository repository, IFileService fileService)
        {
            _repository = repository;
            _fileService = fileService;
        }

        public Task<IEnumerable<Product>> GetAllAsync(ProductCategory? category = null, bool onlyActive = false)
        {
            return _repository.GetAllAsync(category, onlyActive);
        }

        public Task<Product?> GetByIdAsync(int id)
        {
            return _repository.GetByIdAsync(id);
        }

        public async Task<OperationResult> AddAsync(Product product, IFormFile? image = null)
        {
            string? newPath = null;

            // Tint products never have an image
            if (image is { Length: > 0 } && product.Category != ProductCategory.Tint)
            {
                var saved = await _fileService.SaveProductImageAsync(image);
                if (!saved.Success)
                {
                    return OperationResult.Fail(saved.Error!);
                }
                newPath = saved.Path;
                product.ImagePath = newPath;
            }

            var check = ValidateAndClean(product);
            if (!check.Success)
            {
                if (newPath != null)
                {
                    _fileService.DeleteProductImage(newPath);
                }
                return check;
            }

            product.Id = await _repository.InsertAsync(product);
            return OperationResult.Ok();
        }

        public async Task<OperationResult> UpdateAsync(Product product, IFormFile? image = null)
        {
            var existing = await _repository.GetByIdAsync(product.Id);
            if (existing == null)
            {
                return OperationResult.Fail("Product not found.");
            }

            // Keep the old image unless a new one is uploaded
            product.ImagePath = existing.ImagePath;
            string? newPath = null;

            if (image is { Length: > 0 } && product.Category != ProductCategory.Tint)
            {
                var saved = await _fileService.SaveProductImageAsync(image);
                if (!saved.Success)
                {
                    return OperationResult.Fail(saved.Error!);
                }
                newPath = saved.Path;
                product.ImagePath = newPath;
            }

            var check = ValidateAndClean(product);
            if (!check.Success)
            {
                if (newPath != null)
                {
                    _fileService.DeleteProductImage(newPath);
                }
                return check;
            }

            var updated = await _repository.UpdateAsync(product);
            if (!updated)
            {
                if (newPath != null)
                {
                    _fileService.DeleteProductImage(newPath);
                }
                return OperationResult.Fail("Product not found.");
            }

            // The old file is not needed any more if it was replaced or removed
            if (existing.ImagePath != null && existing.ImagePath != product.ImagePath)
            {
                _fileService.DeleteProductImage(existing.ImagePath);
            }

            return OperationResult.Ok();
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var product = await _repository.GetByIdAsync(id);
            if (product == null)
            {
                return false;
            }

            var deleted = await _repository.DeleteAsync(id);
            if (deleted && product.ImagePath != null)
            {
                _fileService.DeleteProductImage(product.ImagePath);
            }
            return deleted;
        }

        public Task<bool> SetActiveAsync(int id, bool isActive)
        {
            return _repository.SetActiveAsync(id, isActive);
        }

        // Checks the rules and removes fields that do not belong to the category
        private static OperationResult ValidateAndClean(Product p)
        {
            p.Name = p.Name?.Trim() ?? string.Empty;

            if (p.Name.Length == 0 || p.Name.Length > 100)
            {
                return OperationResult.Fail("Name is required (maximum 100 characters).");
            }
            if (!Enum.IsDefined(p.Category))
            {
                return OperationResult.Fail("Choose a valid category.");
            }
            if (p.Price < 0)
            {
                return OperationResult.Fail("Price cannot be negative.");
            }

            switch (p.Category)
            {
                case ProductCategory.Tint:
                    {
                        if (p.TintPercent == null || !AllowedTintPercents.Contains(p.TintPercent.Value))
                        {
                            return OperationResult.Fail("Tint must be 5, 20, 35 or 50 percent.");
                        }
                        p.WrapColorHex = null;
                        p.ImagePath = null;
                        break;
                    }
                case ProductCategory.Wrap:
                    {
                        var hasColor = !string.IsNullOrWhiteSpace(p.WrapColorHex);
                        if (hasColor && !HexColor.IsMatch(p.WrapColorHex!))
                        {
                            return OperationResult.Fail("Colour must look like #RRGGBB.");
                        }
                        if (!hasColor && string.IsNullOrWhiteSpace(p.ImagePath))
                        {
                            return OperationResult.Fail("A wrap needs a colour or a texture image.");
                        }
                        p.TintPercent = null;
                        break;
                    }
                default:
                    {
                        if (string.IsNullOrWhiteSpace(p.ImagePath))
                        {
                            return OperationResult.Fail("This product needs an image.");
                        }
                        p.TintPercent = null;
                        p.WrapColorHex = null;
                        break;
                    }
            }

            return OperationResult.Ok();
        }
    }
}