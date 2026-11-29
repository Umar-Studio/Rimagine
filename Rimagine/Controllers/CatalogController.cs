using Microsoft.AspNetCore.Mvc;
using Rimagine.Models.Enums;
using Rimagine.Models.ViewModels;
using Rimagine.Services;

namespace Rimagine.Controllers
{
    public class CatalogController : Controller
    {
        private readonly IProductService _products;

        public CatalogController(IProductService products)
        {
            _products = products;
        }

        public async Task<IActionResult> Index(ProductCategory? category)
        {
            var model = new ProductListViewModel
            {
                Products = await _products.GetAllAsync(category, onlyActive: true),
                SelectedCategory = category
            };
            return View(model);
        }
    }
}