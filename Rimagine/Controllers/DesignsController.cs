using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rimagine.Models.Enums;
using Rimagine.Services;

namespace Rimagine.Controllers
{
    [Authorize]
    public class DesignsController : Controller
    {
        private readonly IProductService _products;

        public DesignsController(IProductService products)
        {
            _products = products;
        }

        public IActionResult Editor()
        {
            return View();
        }

        public async Task<IActionResult> ProductPanel(ProductCategory? category)
        {
            var items = await _products.GetAllAsync(category, onlyActive: true);
            return PartialView("_ProductThumbs", items);
        }
    }
}