using Microsoft.AspNetCore.Identity;
using System.ComponentModel.DataAnnotations;

namespace Rimagine.Models.Entities
{
    public class ApplicationUser: IdentityUser
    {
        [Required]
        [MaxLength(100)]
        public string ShopName { get; set; } = string.Empty;
    }
}
