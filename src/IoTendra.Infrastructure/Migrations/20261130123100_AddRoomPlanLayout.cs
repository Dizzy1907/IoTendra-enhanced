using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IoTendra.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddRoomPlanLayout : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "PlanH",
                table: "SubAccounts",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PlanW",
                table: "SubAccounts",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PlanX",
                table: "SubAccounts",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PlanY",
                table: "SubAccounts",
                type: "INTEGER",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PlanH",
                table: "SubAccounts");

            migrationBuilder.DropColumn(
                name: "PlanW",
                table: "SubAccounts");

            migrationBuilder.DropColumn(
                name: "PlanX",
                table: "SubAccounts");

            migrationBuilder.DropColumn(
                name: "PlanY",
                table: "SubAccounts");
        }
    }
}
