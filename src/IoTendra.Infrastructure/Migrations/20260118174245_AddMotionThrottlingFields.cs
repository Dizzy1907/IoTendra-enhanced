using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace IoTendra.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMotionThrottlingFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "AlertStartedAt",
                table: "AutomationRules",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "AlertTriggerCount",
                table: "AutomationRules",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastSmsEmailSentAt",
                table: "AutomationRules",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AlertStartedAt",
                table: "AutomationRules");

            migrationBuilder.DropColumn(
                name: "AlertTriggerCount",
                table: "AutomationRules");

            migrationBuilder.DropColumn(
                name: "LastSmsEmailSentAt",
                table: "AutomationRules");
        }
    }
}
