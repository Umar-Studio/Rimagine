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
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _designs.DeleteAsync(id);
            TempData[result.Success ? "Success" : "Error"] =
                result.Success ? "Design deleted." : result.Error;

            return RedirectToAction(nameof(Index));
        }
        public async Task<IActionResult> Editor(int id)
        {
            var design = await _designs.GetByIdAsync(id);
            if (design == null)
            {
                return NotFound();
            }

            var products = await _products.GetAllAsync();

            var model = new DesignEditorViewModel
            {
                Design = design,
                Products = products.Select(p => new EditorProductViewModel
                {
                    Id = p.Id,
                    Name = p.Name,
                    Category = (int)p.Category,
                    ImageUrl = p.ImagePath != null ? Url.Content("~/" + p.ImagePath) : null,
                    Color = p.WrapColorHex,
                    Tint = p.TintPercent
                }).ToList()
            };

            return View(model);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Save([FromBody] SaveLayoutRequest? request)
        {
            if (request == null)
            {
                return BadRequest(new { error = "Empty request." });
            }

            var result = await _designs.SaveLayoutAsync(request.DesignId, request.LayoutJson);
            if (!result.Success)
            {
                return BadRequest(new { error = result.Error });
            }

            return Ok(new { savedAt = DateTime.UtcNow });
        }

        public async Task<IActionResult> Layout(int id)
        {
            var design = await _designs.GetByIdAsync(id);
            if (design == null)
            {
                return NotFound();
            }
            if (string.IsNullOrWhiteSpace(design.LayoutJson))
            {
                return NoContent(); 
            }

            return Content(design.LayoutJson, "application/json");
        }

        public async Task<IActionResult> ProductPanel(ProductCategory? category)
        {
            var items = await _products.GetAllAsync(category, onlyActive: true);
            return PartialView("_ProductThumbs", items);
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> SaveResult([FromBody] SaveResultRequest? request)
        {
            if (request == null)
            {
                return BadRequest(new { error = "Empty request." });
            }

            var result = await _designs.SaveResultAsync(request.DesignId, request.ImageBase64);
            if (!result.Success)
            {
                return BadRequest(new { error = result.Error });
            }

            return Ok(new { savedAt = DateTime.UtcNow });
        }
    }
}