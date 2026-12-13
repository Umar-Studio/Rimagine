namespace Rimagine.Services
{
    public interface IFileService
    {
        Task<(bool Success, string? Path, string? Error)> SaveProductImageAsync(IFormFile file);
        void DeleteProductImage(string relativePath);

        Task<(bool Success, string? Path, string? Error)> SaveCarPhotoAsync(IFormFile file);
        void DeleteCarPhoto(string relativePath);
        Task<(bool Success, string? Path, string? Error)> SaveResultImageAsync(byte[] bytes);
        void DeleteResultImage(string relativePath);
    }

    public class FileService : IFileService
    {
        private const long MaxProductImageBytes = 2 * 1024 * 1024; // 2 MB
        private const long MaxCarPhotoBytes = 8 * 1024 * 1024;     // 8 MB
        private const long MaxResultImageBytes = 3 * 1024 * 1024;  // 3 MB

        private static readonly string[] CarPhotoExtensions = { ".png", ".jpg", ".jpeg", ".webp" };

        private readonly IWebHostEnvironment _env;

        public FileService(IWebHostEnvironment env)
        {
            _env = env;
        }

        // ---------- Product images (PNG only) ----------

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

            var detected = DetectImageExtension(await ReadHeaderAsync(file));
            if (detected != ".png")
            {
                return (false, null, "This file is not a real PNG image.");
            }

            return await SaveFileAsync(file, "products", ".png");
        }

        public void DeleteProductImage(string relativePath)
        {
            DeleteFile("products", relativePath);
        }

        // ---------- Car photos (PNG, JPG, WEBP) ----------

        public async Task<(bool Success, string? Path, string? Error)> SaveCarPhotoAsync(IFormFile file)
        {
            if (file.Length == 0)
            {
                return (false, null, "The file is empty.");
            }
            if (file.Length > MaxCarPhotoBytes)
            {
                return (false, null, "The photo is too large. Maximum size is 8 MB.");
            }

            var extension = System.IO.Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!CarPhotoExtensions.Contains(extension))
            {
                return (false, null, "Only PNG, JPG or WEBP photos are allowed.");
            }

            var detected = DetectImageExtension(await ReadHeaderAsync(file));
            if (detected == null)
            {
                return (false, null, "This file is not a real PNG, JPG or WEBP image.");
            }

            return await SaveFileAsync(file, "cars", detected);
        }

        public void DeleteCarPhoto(string relativePath)
        {
            DeleteFile("cars", relativePath);
        }

        // ---------- Result images (the finished preview: a JPEG made by the browser) ----------
        public async Task<(bool Success, string? Path, string? Error)> SaveResultImageAsync(byte[] bytes)
        {
            if (bytes.Length == 0)
            {
                return (false, null, "The image is empty.");
            }
            if (bytes.Length > MaxResultImageBytes)
            {
                return (false, null, "The image is too large. Maximum size is 3 MB.");
            }

            // Our own page made this picture, but the browser is still not trusted: it must be a real JPEG
            if (DetectImageExtension(bytes.Take(12).ToArray()) != ".jpg")
            {
                return (false, null, "The image is not a real JPEG.");
            }

            var folder = System.IO.Path.Combine(_env.WebRootPath, "uploads", "results");
            Directory.CreateDirectory(folder);

            var fileName = Guid.NewGuid().ToString("N") + ".jpg";
            await File.WriteAllBytesAsync(System.IO.Path.Combine(folder, fileName), bytes);

            return (true, "uploads/results/" + fileName, null);
        }

        public void DeleteResultImage(string relativePath)
        {
            DeleteFile("results", relativePath);
        }

        // ---------- Shared helpers ----------

        private static async Task<byte[]> ReadHeaderAsync(IFormFile file)
        {
            var header = new byte[12];
            await using var stream = file.OpenReadStream();
            var read = await stream.ReadAsync(header.AsMemory(0, header.Length));
            return header.AsSpan(0, read).ToArray();
        }

        // Looks at the first bytes of the file and says what it really is
        private static string? DetectImageExtension(byte[] h)
        {
            // PNG starts with: 89 50 4E 47 0D 0A 1A 0A
            if (h.Length >= 8 && h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47
                && h[4] == 0x0D && h[5] == 0x0A && h[6] == 0x1A && h[7] == 0x0A)
            {
                return ".png";
            }

            // JPEG starts with: FF D8 FF
            if (h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF)
            {
                return ".jpg";
            }

            // WEBP is: "RIFF" + 4 size bytes + "WEBP"
            if (h.Length >= 12 && h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
                && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50)
            {
                return ".webp";
            }

            return null;
        }

        private async Task<(bool Success, string? Path, string? Error)> SaveFileAsync(
            IFormFile file, string folderName, string extension)
        {
            var folder = System.IO.Path.Combine(_env.WebRootPath, "uploads", folderName);
            Directory.CreateDirectory(folder);

            var fileName = Guid.NewGuid().ToString("N") + extension;
            var fullPath = System.IO.Path.Combine(folder, fileName);

            await using (var target = new FileStream(fullPath, FileMode.Create))
            {
                await file.CopyToAsync(target);
            }

            return (true, "uploads/" + folderName + "/" + fileName, null);
        }

        private void DeleteFile(string folderName, string relativePath)
        {
            var fileName = System.IO.Path.GetFileName(relativePath);
            var fullPath = System.IO.Path.Combine(_env.WebRootPath, "uploads", folderName, fileName);

            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }
    }
}