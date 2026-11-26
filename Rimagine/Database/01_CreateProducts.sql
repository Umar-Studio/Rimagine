IF OBJECT_ID('dbo.Products', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        Id INT IDENTITY PRIMARY KEY,
        Name NVARCHAR(100) NOT NULL,
        Category TINYINT NOT NULL,
        Price DECIMAL(10,2) NOT NULL,
        Description NVARCHAR(500) NULL,
        ImagePath NVARCHAR(200) NULL,
        WrapColorHex NCHAR(7) NULL,
        TintPercent TINYINT NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END