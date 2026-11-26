namespace Rimagine.Models
{
    public class OperationResult
    {
        public bool Success { get; private set; }
        public string? Error { get; private set; }

        public static OperationResult Ok()
        {
            return new OperationResult { Success = true };
        }

        public static OperationResult Fail(string error)
        {
            return new OperationResult { Success = false, Error = error };
        }
    }
}