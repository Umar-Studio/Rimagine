using Rimagine.Models.Enums;

namespace Rimagine.Models.Entities
{
    public class Design
    {
        public int Id { get; set; }
        public string ShareToken { get; set; } = string.Empty;
        public string? CustomerLabel { get; set; }
        public string CarImagePath { get; set; } = string.Empty;
        public CarFacing CarFacing { get; set; }
        public string? LayoutJson { get; set; }
        public string? ResultImagePath { get; set; }
        public string? PolishedImagePath { get; set; }
        public bool PolishAccepted { get; set; }
        public byte PolishCount { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}