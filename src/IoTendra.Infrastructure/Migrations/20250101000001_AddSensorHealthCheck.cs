using Microsoft.EntityFrameworkCore.Migrations;

namespace IoTendra.Infrastructure.Migrations
{
    public partial class AddSensorHealthCheck : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsSystemRule",
                table: "AutomationRules",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsSystemRule",
                table: "AutomationRules");
        }
    }
}
