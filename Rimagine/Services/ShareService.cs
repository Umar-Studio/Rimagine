using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Rimagine.Helpers;
using Rimagine.Models.Entities;
using Rimagine.Models.ViewModels;
using Rimagine.Repositories;

namespace Rimagine.Services
{
    public interface IShareService
    {
        Task<SharedDesignViewModel?> GetByTokenAsync(string token);
    }

    public class ShareService : IShareService
    {
        // Our tokens are exactly 12 letters or digits
        private static readonly Regex TokenFormat = new("^[A-Za-z0-9]{12}$");

        private readonly IDesignRepository _designs;
        private readonly IProductService _products;
        private readonly UserManager<ApplicationUser> _userManager;

        public ShareService(
            IDesignRepository designs,
            IProductService products,
            UserManager<ApplicationUser> userManager)
        {
            _designs = designs;
            _products = products;
            _userManager = userManager;
        }

        // Returns null for ANY reason it cannot show a page (wrong format, no such design).
        // The caller answers all of them the same way, so a guesser learns nothing.
        public async Task<SharedDesignViewModel?> GetByTokenAsync(string token)
        {
            if (string.IsNullOrEmpty(token) || !TokenFormat.IsMatch(token))
            {
                return null;
            }

            var design = await _designs.GetByTokenAsync(token);

            // The database comparison ignores upper/lower case. We want an exact match.
            if (design == null || !string.Equals(design.ShareToken, token, StringComparison.Ordinal))
            {
                return null;
            }

            // One shop, one owner: the shop name is the owner's ShopName
            var shopName = await _userManager.Users
                .Select(u => u.ShopName)
                .FirstOrDefaultAsync();

            // Which products does the saved layout use? Show only the ones that are still ACTIVE.
            var usedIds = ReadProductIds(design.LayoutJson);
            var activeProducts = await _products.GetAllAsync(null, true); // this list comes from the cache

            var used = activeProducts
                .Where(p => usedIds.Contains(p.Id))
                .OrderBy(p => p.Category)
                .Select(p => new SharedProductViewModel
                {
                    Name = p.Name,
                    CategoryName = p.Category.GetDisplayName(),
                    Price = p.Price
                })
                .ToList();

            return new SharedDesignViewModel
            {
                ShopName = string.IsNullOrWhiteSpace(shopName) ? "Car modification shop" : shopName,
                BeforeImagePath = design.CarImagePath,
                AfterImagePath = design.ResultImagePath,
                Products = used
            };
        }

        // Reads every "productId" from the layout text. Bad or missing data simply gives an empty list.
        private static HashSet<int> ReadProductIds(string? layoutJson)
        {
            var ids = new HashSet<int>();
            if (string.IsNullOrWhiteSpace(layoutJson))
            {
                return ids;
            }

            try
            {
                using var document = JsonDocument.Parse(layoutJson);

                if (document.RootElement.TryGetProperty("items", out var items)
                    && items.ValueKind == JsonValueKind.Array)
                {
                    foreach (var item in items.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.Object
                            && item.TryGetProperty("productId", out var id)
                            && id.ValueKind == JsonValueKind.Number
                            && id.TryGetInt32(out var value))
                        {
                            ids.Add(value);
                        }
                    }
                }
            }
            catch (JsonException)
            {
                // the layout is not valid JSON: show no products
            }

            return ids;
        }
    }
}