using Rimagine.Models.Enums;

namespace Rimagine.Models.ViewModels
{
    public class CategoryMenuViewModel
    {
        public string ControllerName { get; set; } = string.Empty;
        public string ActionName { get; set; } = "Index";
        public ProductCategory? Selected { get; set; }
        public string CssClass { get; set; } = string.Empty;
    }
}