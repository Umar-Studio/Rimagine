namespace Rimagine.Models.ViewModels
{
    // Everything the PUBLIC share page may know. Nothing more.
    public class SharedDesignViewModel
    {
        public string ShopName { get; set; } = string.Empty;
        public string BeforeImagePath { get; set; } = string.Empty;
        public string? AfterImagePath { get; set; }          // null until the owner saved a preview
        public List<SharedProductViewModel> Products { get; set; } = new();
    }

    public class SharedProductViewModel
    {
        public string Name { get; set; } = string.Empty;
        public string CategoryName { get; set; } = string.Empty;
        public decimal Price { get; set; }
    }
}