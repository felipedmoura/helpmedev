<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('content_sources', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('slug', 80)->unique();
            $table->string('connector', 32);
            $table->string('name', 120);
            $table->string('homepage_url', 2048);

            // Policy: declared in database/data/content-sources.json and overwritten by `content:sources-sync`.
            $table->jsonb('config')->default('{}');
            $table->boolean('enabled')->default(true);
            $table->boolean('auto_publish')->default(true);
            $table->unsignedSmallInteger('reliability')->default(50);
            $table->unsignedInteger('interval_minutes')->default(60);
            $table->jsonb('default_topics')->default('[]');

            // Runtime state: owned by the ingestion engine, never touched by the sync.
            $table->jsonb('cursor')->default('{}');
            $table->string('health', 16)->default('unknown');
            $table->unsignedSmallInteger('consecutive_failures')->default(0);
            $table->timestamp('last_attempt_at')->nullable();
            $table->timestamp('last_success_at')->nullable();
            $table->timestamp('next_run_at')->nullable();
            $table->string('last_error_code', 32)->nullable();
            $table->timestamps();

            // Finds the sources that are due, in order.
            $table->index(['enabled', 'next_run_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('content_sources');
    }
};
