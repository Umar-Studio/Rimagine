using System.ComponentModel.DataAnnotations;
using Rimagine.Models.Enums;

namespace Rimagine.Models.ViewModels
{
    public class DesignNewViewModel
    {
        [Display(Name = "Customer name (optional)")]
        [StringLength(100)]
        public string? CustomerLabel { get; set; }

        [Required(ErrorMessage = "Choose which way the car faces.")]
        public CarFacing? Facing { get; set; }

        [Required(ErrorMessage = "Please choose a car photo.")]
        [Display(Name = "Car photo")]
        public IFormFile? CarPhoto { get; set; }
    }
}