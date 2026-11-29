IF OBJECT_ID('dbo.Designs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Designs (
        Id INT IDENTITY PRIMARY KEY,
        ShareToken CHAR(12) NOT NULL UNIQUE,
        CustomerLabel NVARCHAR(100) NULL,
        CarImagePath NVARCHAR(200) NOT NULL,
        CarFacing TINYINT NOT NULL,
        LayoutJson NVARCHAR(MAX) NULL,
        ResultImagePath NVARCHAR(200) NULL,
        PolishedImagePath NVARCHAR(200) NULL,
        PolishAccepted BIT NOT NULL DEFAULT 0,
        PolishCount TINYINT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END