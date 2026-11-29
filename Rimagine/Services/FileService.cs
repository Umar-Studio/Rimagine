namespace Rimagine.Services
{
    public interface IFileService
    {
        Task<(bool Success, string? Path, string? Error)> SaveProductImageAsync(IFormFile file);
        void DeleteProductImage(string relativePath);
    }

    public class FileService : IFileService
    {
        private const long MaxProductImageBytes = 2 * 1024 * 1024; // 2 MB
        private static readonly byte[] PngSignature = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };

        private readonly IWebHostEnvironment _env;

        public FileService(IWebHostEnvironment env)
        {
            _env = env;
        }

        public async Task<(bool Success, string? Path, string? Error)> SaveProductImageAsync(IFormFile file)
        {
            if (file.Length == 0)
            {
                return (false, null, "The file is empty.");
            }
            if (file.Length > MaxProductImageBytes)
            {
                return (false, null, "Image is too large. Maximum size is 2 MB.");
            }

            var extension = System.IO.Path.GetExtension(file.FileName).ToLowerInvariant();
            if (extension != ".png")
            {
                return (false, null, "Only PNG images are allowed.");
            }

            var header = new byte[PngSignature.Length];
            await using (var stream = file.OpenReadStream())
            {
                var read = await stream.ReadAsync(header.AsMemory(0, header.Length));
                if (read < header.Length || !header.SequenceEqual(PngSignature))
                {
                    return (false, null, "This file is not a real PNG image.");
                }
            }

            var folder = System.IO.Path.Combine(_env.WebRootPath, "uploads", "products");
            Directory.CreateDirectory(folder);

            var fileName = Guid.NewGuid().ToString("N") + ".png";
            var fullPath = System.IO.Path.Combine(folder, fileName);

            await using (var target = new FileStream(fullPath, FileMode.Create))
            {
                await file.CopyToAsync(target);
            }

            return (true, "uploads/products/" + fileName, null);
        }

        public void DeleteProductImage(string relativePath)
        {
            var fileName = System.IO.Path.GetFileName(relativePath);
            var fullPath = System.IO.Path.Combine(_env.WebRootPath, "uploads", "products", fileName);

            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }
    }
}