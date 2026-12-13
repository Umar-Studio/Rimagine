using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Rimagine.Services;

namespace Rimagine.Controllers
{
    public class ShareController : Controller
    {
        private readonly IShareService _share;

        public ShareController(IShareService share)
        {
            _share = share;
        }

        [HttpGet("/d/{token}")]
        [EnableRateLimiting("share")]
        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public async Task<IActionResult> Index(string token)
        {
            var model = await _share.GetByTokenAsync(token);

            if (model == null)
            {
                Response.StatusCode = StatusCodes.Status404NotFound;
                return View("NotFound");
            }

            return View(model);
        }
    }
}