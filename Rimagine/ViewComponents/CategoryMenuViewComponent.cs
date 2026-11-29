using Microsoft.AspNetCore.Mvc;
using Rimagine.Models.Enums;
using Rimagine.Models.ViewModels;

namespace Rimagine.ViewComponents
{
    public class CategoryMenuViewComponent : ViewComponent
    {
        public IViewComponentResult Invoke(
            string controllerName,
            string actionName = "Index",
            ProductCategory? selected = null,
            string cssClass = "")
        {
            var model = new CategoryMenuViewModel
            {
                ControllerName = controllerName,
                ActionName = actionName,
                Selected = selected,
                CssClass = cssClass
            };

            return View(model);
        }
    }
}