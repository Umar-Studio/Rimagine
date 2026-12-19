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
        Task<OperationResult> SaveResultAsync(int designId, string? imageBase64);
        Task<OperationResult> DeleteAsync(int id);
    }

    public class DesignService : IDesignService
    {
        private const string TokenAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
        private const int TokenLength = 12;

        private const int MaxLayoutChars = 6_000_000; // about 6 MB of text (the masks are inside)
        private const int MaxItems = 50;
        private const int MaxMaskChars = 2_000_000;   // one mask picture, as text
        private const int MaxResultBase64Chars = 4_200_000; // about 3 MB of picture, written as text
        private const string PngDataPrefix = "data:image/png;base64,";

        private static readonly HashSet<string> AllowedItemTypes = new() { "wheel", "point", "tint", "wrap" };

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

                foreach (var item in items.EnumerateArray())
                {
                    if (item.ValueKind != JsonValueKind.Object
                        || !item.TryGetProperty("type", out var typeElement)
                        || typeElement.ValueKind != JsonValueKind.String
                        || !AllowedItemTypes.Contains(typeElement.GetString()!))
                    {
                        return OperationResult.Fail("The layout contains an unknown item.");
                    }

                    if (item.TryGetProperty("maskPng", out var mask))
                    {
                        var text = mask.ValueKind == JsonValueKind.String ? mask.GetString()! : null;

                        if (text == null
                            || text.Length > MaxMaskChars
                            || (text.Length > 0 && !text.StartsWith(PngDataPrefix, StringComparison.Ordinal)))
                        {
                            return OperationResult.Fail("The area picture is too large or not valid.");
                        }
                    }
                }
            }
            catch (JsonException)
            {
                return OperationResult.Fail("The layout is not valid JSON.");
            }

            var saved = await _repository.UpdateLayoutAsync(designId, layoutJson);
            return saved ? OperationResult.Ok() : OperationResult.Fail("Design not found.");
        }

        public async Task<OperationResult> SaveResultAsync(int designId, string? imageBase64)
        {
            if (string.IsNullOrWhiteSpace(imageBase64))
            {
                return OperationResult.Fail("The image is empty.");
            }
            if (imageBase64.Length > MaxResultBase64Chars)
            {
                return OperationResult.Fail("The image is too large.");
            }

            var design = await _repository.GetByIdAsync(designId);
            if (design == null)
            {
                return OperationResult.Fail("Design not found.");
            }

            var text = imageBase64;
            var comma = text.IndexOf(',');
            if (text.StartsWith("data:", StringComparison.OrdinalIgnoreCase) && comma >= 0)
            {
                text = text[(comma + 1)..];
            }

            byte[] bytes;
            try
            {
                bytes = Convert.FromBase64String(text);
            }
            catch (FormatException)
            {
                return OperationResult.Fail("The image is not valid.");
            }

            var saved = await _fileService.SaveResultImageAsync(bytes);
            if (!saved.Success)
            {
                return OperationResult.Fail(saved.Error!);
            }

            try
            {
                var updated = await _repository.UpdateResultImageAsync(designId, saved.Path!);
                if (!updated)
                {
                    _fileService.DeleteResultImage(saved.Path!);
                    return OperationResult.Fail("Design not found.");
                }
            }
            catch
            {
                _fileService.DeleteResultImage(saved.Path!);
                throw;
            }

            if (!string.IsNullOrEmpty(design.ResultImagePath))
            {
                _fileService.DeleteResultImage(design.ResultImagePath);
            }

            return OperationResult.Ok();
        }

        public async Task<OperationResult> DeleteAsync(int id)
        {
            var design = await _repository.GetByIdAsync(id);
            if (design == null)
            {
                return OperationResult.Fail("Design not found.");
            }

            var deleted = await _repository.DeleteAsync(id);
            if (!deleted)
            {
                return OperationResult.Fail("Design not found.");
            }
            _fileService.DeleteCarPhoto(design.CarImagePath);
            if (!string.IsNullOrEmpty(design.ResultImagePath))
            {
                _fileService.DeleteResultImage(design.ResultImagePath);
            }

            return OperationResult.Ok();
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