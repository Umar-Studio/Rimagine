using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Rimagine.Models.Entities;
using Rimagine.Models.Enums;
using Rimagine.Models.ViewModels;
using Rimagine.Services;

namespace Rimagine.Controllers
{
    [Authorize]
    public class ProductsController : Controller
    {
        private readonly IProductService _products;

        public ProductsController(IProductService products)
        {
            _products = products;
        }

        // GET /Products   or   /Products?category=1  (query string)
        public async Task<IActionResult> Index(ProductCategory? category)
        {
            var model = new ProductListViewModel
            {
                Products = await _products.GetAllAsync(category),
                SelectedCategory = category
            };
            return View(model);
        }

        public IActionResult Create()
        {
            return View(new ProductFormViewModel());
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Create(ProductFormViewModel model)
        {
            if (!ModelState.IsValid)
            {
                return View(model);
            }

            var result = await _products.AddAsync(ToEntity(model), model.ImageFile);
            if (!result.Success)
            {
                ModelState.AddModelError(string.Empty, result.Error!);
                return View(model);
            }

            TempData["Success"] = "Product added.";
            return RedirectToAction(nameof(Index));
        }

        public async Task<IActionResult> Edit(int id)
        {
            var product = await _products.GetByIdAsync(id);
            if (product == null)
            {
                return NotFound();
            }
            return View(ToViewModel(product));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Edit(ProductFormViewModel model)
        {
            if (!ModelState.IsValid)
            {
                return View(model);
            }

            var result = await _products.UpdateAsync(ToEntity(model), model.ImageFile);
            if (!result.Success)
            {
                ModelState.AddModelError(string.Empty, result.Error!);
                return View(model);
            }

            TempData["Success"] = "Product updated.";
            return RedirectToAction(nameof(Index));
        }

        public async Task<IActionResult> Delete(int id)
        {
            var product = await _products.GetByIdAsync(id);
            if (product == null)
            {
                return NotFound();
            }
            return View(product);
        }

        [HttpPost, ActionName("Delete")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> DeleteConfirmed(int id)
        {
            await _products.DeleteAsync(id);
            TempData["Success"] = "Product deleted.";
            return RedirectToAction(nameof(Index));
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> ToggleActive(int id)
        {
            var product = await _products.GetByIdAsync(id);
            if (product == null)
            {
                return NotFound();
            }
            await _products.SetActiveAsync(id, !product.IsActive);
            return RedirectToAction(nameof(Index));
        }

        private static Product ToEntity(ProductFormViewModel m)
        {
            return new Product
            {
                Id = m.Id,
                Name = m.Name,
                Category = m.Category!.Value,
                Price = m.Price,
                Description = m.Description,
                WrapColorHex = m.WrapColorHex,
                TintPercent = m.TintPercent,
                IsActive = m.IsActive
            };
        }

        private static ProductFormViewModel ToViewModel(Product p)
        {
            return new ProductFormViewModel
            {
                Id = p.Id,
                Name = p.Name,
                Category = p.Category,
                Price = p.Price,
                Description = p.Description,
                WrapColorHex = p.WrapColorHex,
                TintPercent = p.TintPercent,
                IsActive = p.IsActive,
                ExistingImagePath = p.ImagePath
            };
        }
    }
}