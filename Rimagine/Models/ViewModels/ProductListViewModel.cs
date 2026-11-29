using Rimagine.Models.Enums;
using Rimagine.Models.Entities;

namespace Rimagine.Models.ViewModels
{
    public class ProductListViewModel
    {
        public IEnumerable<Product> Products { get; set; } = new List<Product>();
        public ProductCategory? SelectedCategory { get; set; }
    }
}