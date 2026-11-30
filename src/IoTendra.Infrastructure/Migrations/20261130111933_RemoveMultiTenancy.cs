using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IoTendra.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RemoveMultiTenancy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Devices_Tenants_TenantId",
                table: "Devices");

            migrationBuilder.DropForeignKey(
                name: "FK_SubAccounts_Tenants_TenantId",
                table: "SubAccounts");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_RoleTemplates_RoleTemplateId",
                table: "Users");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Tenants_TenantId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_RoleTemplateId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_TenantId_UserName",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_SubAccounts_TenantId",
                table: "SubAccounts");

            migrationBuilder.DropIndex(
                name: "IX_Devices_TenantId",
                table: "Devices");

            migrationBuilder.DropColumn(
                name: "RoleTemplateId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "TenantId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "TenantId",
                table: "SubAccounts");

            migrationBuilder.DropColumn(
                name: "TenantId",
                table: "Devices");

            migrationBuilder.CreateIndex(
                name: "IX_Users_UserName",
                table: "Users",
                column: "UserName",
                unique: true);
            // Tenants/RoleTemplates are dropped in the next migration (DropTenantTables).
            // EF SQLite rebuilds tables at the END of a migration, so dropping them here would
            // fire the old ON DELETE CASCADE and wipe Users/Devices/SubAccounts.
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // One-way: SQLite cannot re-add FKs, and dropped tenant data cannot come back. Restore a DB backup instead.
            throw new NotSupportedException("RemoveMultiTenancy cannot be reverted. Restore the database file from a backup.");
        }
    }
}
