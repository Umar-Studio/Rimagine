namespace Rimagine.Models.ViewModels
{
    public class SaveLayoutRequest
    {
        public int DesignId { get; set; }
        public string? LayoutJson { get; set; }
    }
}