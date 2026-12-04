using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Terminus.DAL.Migrations
{
    /// <inheritdoc />
    public partial class AddServiceAlerts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "service_alerts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    status = table.Column<short>(type: "smallint", nullable: false),
                    cause = table.Column<short>(type: "smallint", nullable: false),
                    effect = table.Column<short>(type: "smallint", nullable: false),
                    severity = table.Column<short>(type: "smallint", nullable: false),
                    published_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    published_by = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_alerts", x => x.id);
                    table.CheckConstraint("ck_service_alerts_cause", "cause BETWEEN 1 AND 13");
                    table.CheckConstraint("ck_service_alerts_effect", "effect BETWEEN 1 AND 11");
                    table.CheckConstraint("ck_service_alerts_severity", "severity BETWEEN 1 AND 4");
                    table.CheckConstraint("ck_service_alerts_status", "status IN (0, 1)");
                });

            migrationBuilder.CreateTable(
                name: "service_alert_entities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    alert_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sequence = table.Column<int>(type: "integer", nullable: false),
                    agency_id = table.Column<Guid>(type: "uuid", nullable: true),
                    route_id = table.Column<Guid>(type: "uuid", nullable: true),
                    route_type = table.Column<short>(type: "smallint", nullable: true),
                    direction_id = table.Column<short>(type: "smallint", nullable: true),
                    stop_id = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_alert_entities", x => x.id);
                    table.CheckConstraint("ck_service_alert_entities_any", "num_nonnulls(agency_id, route_id, route_type, stop_id) > 0");
                    table.CheckConstraint("ck_service_alert_entities_direction", "direction_id IS NULL OR (direction_id IN (0, 1) AND route_id IS NOT NULL)");
                    table.ForeignKey(
                        name: "fk_service_alert_entities_agencies_agency_id",
                        column: x => x.agency_id,
                        principalTable: "agencies",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_service_alert_entities_routes_route_id",
                        column: x => x.route_id,
                        principalTable: "routes",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_service_alert_entities_service_alerts_alert_id",
                        column: x => x.alert_id,
                        principalTable: "service_alerts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_service_alert_entities_stops_stop_id",
                        column: x => x.stop_id,
                        principalTable: "stops",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "service_alert_periods",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    alert_id = table.Column<Guid>(type: "uuid", nullable: false),
                    starts_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ends_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_alert_periods", x => x.id);
                    table.CheckConstraint("ck_service_alert_periods_range", "ends_at IS NULL OR ends_at > starts_at");
                    table.ForeignKey(
                        name: "fk_service_alert_periods_service_alerts_alert_id",
                        column: x => x.alert_id,
                        principalTable: "service_alerts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "service_alert_texts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    alert_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sequence = table.Column<int>(type: "integer", nullable: false),
                    language = table.Column<string>(type: "text", nullable: false),
                    header = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    url = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_service_alert_texts", x => x.id);
                    table.CheckConstraint("ck_service_alert_texts_header", "header <> ''");
                    table.ForeignKey(
                        name: "fk_service_alert_texts_service_alerts_alert_id",
                        column: x => x.alert_id,
                        principalTable: "service_alerts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_service_alert_entities_agency_id",
                table: "service_alert_entities",
                column: "agency_id");

            migrationBuilder.CreateIndex(
                name: "ix_service_alert_entities_route_id",
                table: "service_alert_entities",
                column: "route_id");

            migrationBuilder.CreateIndex(
                name: "ix_service_alert_entities_stop_id",
                table: "service_alert_entities",
                column: "stop_id");

            migrationBuilder.CreateIndex(
                name: "uq_service_alert_entities_alert_sequence",
                table: "service_alert_entities",
                columns: new[] { "alert_id", "sequence" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_service_alert_periods_alert_id",
                table: "service_alert_periods",
                column: "alert_id");

            migrationBuilder.CreateIndex(
                name: "uq_service_alert_texts_alert_language",
                table: "service_alert_texts",
                columns: new[] { "alert_id", "language" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_service_alerts_status",
                table: "service_alerts",
                column: "status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "service_alert_entities");

            migrationBuilder.DropTable(
                name: "service_alert_periods");

            migrationBuilder.DropTable(
                name: "service_alert_texts");

            migrationBuilder.DropTable(
                name: "service_alerts");
        }
    }
}
