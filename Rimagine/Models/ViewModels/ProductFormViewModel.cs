using Rimagine.Models.Enums;
using System.ComponentModel.DataAnnotations;

namespace Rimagine.Models.ViewModels
{
    public class ProductFormViewModel
    {
        public int Id { get; set; }

        [Required(ErrorMessage = "Name is required.")]
        [StringLength(100)]
        public string Name { get; set; } = string.Empty;

        [Required(ErrorMessage = "Choose a category.")]
        public ProductCategory? Category { get; set; }

        [Range(0, 10000000, ErrorMessage = "Enter a valid price.")]
        public decimal Price { get; set; }

        [StringLength(500)]
        public string? Description { get; set; }

        [Display(Name = "Colour")]
        public string? WrapColorHex { get; set; }

        [Display(Name = "Tint strength")]
        public byte? TintPercent { get; set; }

        [Display(Name = "Show to customers")]
        public bool IsActive { get; set; } = true;

        [Display(Name = "Image (PNG, max 2 MB)")]
        public IFormFile? ImageFile { get; set; }

        public string? ExistingImagePath { get; set; }
    }
}