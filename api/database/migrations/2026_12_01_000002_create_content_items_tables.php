<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('content_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('kind', 24);
            $table->string('status', 16)->default('discovered');
            $table->string('title', 300);
            // Plain text taken from the source. Never generated, never HTML.
            $table->text('summary')->nullable();
            $table->string('url', 2048);
            $table->char('url_hash', 64)->unique();
            $table->char('title_fingerprint', 64);
            $table->char('content_hash', 64);
            $table->string('author', 120)->nullable();
            $table->string('language', 8)->nullable();
            // Null when the source gave no date: dates are never invented.
            $table->timestamp('published_at')->nullable();
            $table->timestamp('discovered_at');

            $table->jsonb('topics')->default('[]');
            $table->jsonb('technologies')->default('[]');
            // Evidence per topic: score and the methods that produced it (source_tag, technology, keyword, default).
            $table->jsonb('classification')->default('{}');

            $table->double('quality_score')->default(0);
            $table->jsonb('score_breakdown')->default('{}');
            $table->string('rejection_reason', 24)->nullable();

            $table->foreignUuid('primary_source_id')->nullable()->constrained('content_sources')->nullOnDelete();
            $table->timestamps();

            $table->index(['status', 'quality_score']);
            $table->index(['title_fingerprint', 'discovered_at']);
        });

        // "Recent" means published, or discovered when the source gave no date.
        DB::statement('CREATE INDEX content_items_status_recent ON content_items (status, (coalesce(published_at, discovered_at)) DESC)');
        DB::statement('CREATE INDEX content_items_topics_gin ON content_items USING gin (topics jsonb_path_ops)');
        DB::statement('CREATE INDEX content_items_technologies_gin ON content_items USING gin (technologies jsonb_path_ops)');

        DB::statement(<<<'SQL'
            ALTER TABLE content_items ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
                setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                setweight(to_tsvector('simple', coalesce(summary, '')), 'B')
            ) STORED
        SQL);
        DB::statement('CREATE INDEX content_items_search_gin ON content_items USING gin (search_vector)');

        // One row per sighting: the same article on two sources is one item with two mentions.
        Schema::create('content_mentions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('item_id')->constrained('content_items')->cascadeOnDelete();
            $table->foreignUuid('source_id')->constrained('content_sources')->cascadeOnDelete();
            $table->string('external_id', 255);
            $table->string('url', 2048);
            // Engagement as the source reported it (points, comments, stars...), never altered.
            $table->jsonb('metrics')->default('{}');
            $table->timestamp('first_seen_at');
            $table->timestamp('last_seen_at');

            $table->unique(['source_id', 'external_id']);
            $table->index('item_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('content_mentions');
        Schema::dropIfExists('content_items');
    }
};
