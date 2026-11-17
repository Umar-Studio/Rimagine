using System.Data;

namespace Rimagine.Data
{
    public interface IDbConnectionFactory
    {
        IDbConnection CreateConnection();
    }
}
