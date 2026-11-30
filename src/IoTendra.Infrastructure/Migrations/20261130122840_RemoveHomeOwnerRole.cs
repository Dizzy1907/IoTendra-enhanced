using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IoTendra.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RemoveHomeOwnerRole : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Data-only: the RoleType enum is stored as an int, so there is no schema change.
            // HomeOwner was Type = 1. Users move to Admin (Type = 0) before the role row goes away.
            migrationBuilder.Sql(@"UPDATE ""Users"" SET ""RoleId"" = (SELECT ""Id"" FROM ""Roles"" WHERE ""Type"" = 0 LIMIT 1) WHERE ""RoleId"" IN (SELECT ""Id"" FROM ""Roles"" WHERE ""Type"" = 1);");
            migrationBuilder.Sql(@"DELETE FROM ""RolePermissions"" WHERE ""RoleId"" IN (SELECT ""Id"" FROM ""Roles"" WHERE ""Type"" = 1);");
            migrationBuilder.Sql(@"DELETE FROM ""Roles"" WHERE ""Type"" = 1;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // One-way: the deleted HomeOwner role and its user assignments cannot be reconstructed. Restore a DB backup instead.
            throw new NotSupportedException("RemoveHomeOwnerRole cannot be reverted. Restore the database file from a backup.");
        }
    }
}
