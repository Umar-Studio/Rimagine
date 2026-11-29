using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rimagine.Models.Entities;
using Rimagine.Models.Enums;
using Rimagine.Models.ViewModels;
using Rimagine.Services;

namespace Rimagine.Controllers
{
    [Authorize]
    public class DesignsController : Controller
    {
        private readonly IProductService _products;
        private readonly IDesignService _designs;

        public DesignsController(IProductService products, IDesignService designs)
        {
            _products = products;
            _designs = designs;
        }

        public async Task<IActionResult> Index()
        {
            var designs = await _designs.GetAllAsync();
            return View(designs);
        }

        public IActionResult New()
        {
            return View(new DesignNewViewModel());
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> New(DesignNewViewModel model)
        {
            if (!ModelState.IsValid)
            {
                return View(model);
            }

            var design = new Design
            {
                CustomerLabel = model.CustomerLabel,
                CarFacing = model.Facing!.Value
            };

            var result = await _designs.CreateAsync(design, model.CarPhoto);
            if (!result.Success)
            {
                ModelState.AddModelError(string.Empty, result.Error!);
                return View(model);
            }

            return RedirectToAction(nameof(Editor), new { id = design.Id });
        }

        public async Task<IActionResult> Editor(int id)
        {
            var design = await _designs.GetByIdAsync(id);
            if (design == null)
            {
                return NotFound();
            }
            return View(design);
        }

        public async Task<IActionResult> ProductPanel(ProductCategory? category)
        {
            var items = await _products.GetAllAsync(category, onlyActive: true);
            return PartialView("_ProductThumbs", items);
        }
    }
}