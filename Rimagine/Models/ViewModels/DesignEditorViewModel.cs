using Rimagine.Models.Entities;

namespace Rimagine.Models.ViewModels
{
    public class DesignEditorViewModel
    {
        public Design Design { get; set; } = null!;
        public List<EditorProductViewModel> Products { get; set; } = new();
    }

    public class EditorProductViewModel
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public int Category { get; set; }
        public string? ImageUrl { get; set; }
        public string? Color { get; set; }
        public byte? Tint { get; set; }
    }
}