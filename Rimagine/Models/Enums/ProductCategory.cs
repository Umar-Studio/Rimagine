using System.ComponentModel.DataAnnotations;

namespace Rimagine.Models.Enums
{
    public enum ProductCategory: byte
    {
        [Display(Name = "Wheels")]
        Wheels = 1,

        [Display(Name = "Spoiler")]
        Spoiler = 2,

        [Display(Name = "Front Lip / Splitter")]
        FrontLip = 3,

        [Display(Name = "Rear Diffuser / Lip")]
        RearLip = 4,

        [Display(Name = "Mirror Caps")]
        MirrorCap = 5,

        [Display(Name = "Decals")]
        Decal = 6,

        [Display(Name = "Window Tint")]
        Tint = 7,

        [Display(Name = "Wrap / Paint")]
        Wrap = 8
    }
}
