using System.Security.Cryptography;
using System.Text.Json;
using Rimagine.Models;
using Rimagine.Models.Entities;
using Rimagine.Models.Enums;
using Rimagine.Repositories;

namespace Rimagine.Services
{
    public interface IDesignService
    {
        Task<IEnumerable<Design>> GetAllAsync();
        Task<Design?> GetByIdAsync(int id);
        Task<OperationResult> CreateAsync(Design design, IFormFile? photo);
        Task<OperationResult> SaveLayoutAsync(int designId, string? layoutJson);
    }

    public class DesignService : IDesignService
    {
        // No look-alike characters (0, O, 1, l, I) and nothing that needs URL encoding
        private const string TokenAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
        private const int TokenLength = 12;

        private const int MaxLayoutChars = 4_000_000; // about 4 MB of text
        private const int MaxItems = 50;

        private readonly IDesignRepository _repository;
        private readonly IFileService _fileService;

        public DesignService(IDesignRepository repository, IFileService fileService)
        {
            _repository = repository;
            _fileService = fileService;
        }

        public Task<IEnumerable<Design>> GetAllAsync()
        {
            return _repository.GetAllAsync();
        }

        public Task<Design?> GetByIdAsync(int id)
        {
            return _repository.GetByIdAsync(id);
        }

        public async Task<OperationResult> CreateAsync(Design design, IFormFile? photo)
        {
            if (photo == null || photo.Length == 0)
            {
                return OperationResult.Fail("Please choose a car photo.");
            }
            if (!Enum.IsDefined(design.CarFacing))
            {
                return OperationResult.Fail("Choose which way the car faces.");
            }

            design.CustomerLabel = string.IsNullOrWhiteSpace(design.CustomerLabel)
                ? null
                : design.CustomerLabel.Trim();

            if (design.CustomerLabel?.Length > 100)
            {
                return OperationResult.Fail("The customer name is too long (maximum 100 characters).");
            }

            var saved = await _fileService.SaveCarPhotoAsync(photo);
            if (!saved.Success)
            {
                return OperationResult.Fail(saved.Error!);
            }

            design.CarImagePath = saved.Path!;
            design.ShareToken = GenerateToken();

            try
            {
                design.Id = await _repository.InsertAsync(design);
            }
            catch
            {
                // The database failed: do not leave an orphan file on the disk
                _fileService.DeleteCarPhoto(saved.Path!);
                throw;
            }

            return OperationResult.Ok();
        }

        public async Task<OperationResult> SaveLayoutAsync(int designId, string? layoutJson)
        {
            if (string.IsNullOrWhiteSpace(layoutJson))
            {
                return OperationResult.Fail("The layout is empty.");
            }
            if (layoutJson.Length > MaxLayoutChars)
            {
                return OperationResult.Fail("The layout is too large.");
            }

            try
            {
                using var document = JsonDocument.Parse(layoutJson);
                var root = document.RootElement;

                if (root.ValueKind != JsonValueKind.Object
                    || !root.TryGetProperty("items", out var items)
                    || items.ValueKind != JsonValueKind.Array)
                {
                    return OperationResult.Fail("The layout is not valid.");
                }
                if (items.GetArrayLength() > MaxItems)
                {
                    return OperationResult.Fail("The layout has too many items.");
                }
            }
            catch (JsonException)
            {
                return OperationResult.Fail("The layout is not valid JSON.");
            }

            var saved = await _repository.UpdateLayoutAsync(designId, layoutJson);
            return saved ? OperationResult.Ok() : OperationResult.Fail("Design not found.");
        }

        private static string GenerateToken()
        {
            var chars = new char[TokenLength];
            for (var i = 0; i < TokenLength; i++)
            {
                chars[i] = TokenAlphabet[RandomNumberGenerator.GetInt32(TokenAlphabet.Length)];
            }
            return new string(chars);
        }
    }
}