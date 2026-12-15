using IoTendra.Api.Controllers;
using IoTendra.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace IoTendra.Tests.Application
{
    public class RoomNameTests
    {
        [Fact]
        public async Task A_room_needs_a_name_of_its_own()
        {
            using var connection = new SqliteConnection("Data Source=:memory:");
            connection.Open();
            using var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlite(connection).Options);
            db.Database.EnsureCreated();
            var rooms = new SubAccountController(db);
            Task<IActionResult> Add(string name) => rooms.CreateSubAccount(new CreateSubAccountRequest { Name = name });

            (await Add("Kitchen")).Should().BeOfType<OkObjectResult>();
            (await Add(" kitchen ")).Should().BeOfType<BadRequestObjectResult>();
            (await Add("  ")).Should().BeOfType<BadRequestObjectResult>();
            (await Add(new string('x', 61))).Should().BeOfType<BadRequestObjectResult>();
        }
    }
}
