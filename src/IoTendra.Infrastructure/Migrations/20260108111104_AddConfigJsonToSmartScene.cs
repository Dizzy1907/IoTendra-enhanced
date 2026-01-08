using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IoTendra.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddConfigJsonToSmartScene : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ConfigJson",
                table: "SmartScenes",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ConfigJson",
                table: "SmartScenes");
        }
    }
}
