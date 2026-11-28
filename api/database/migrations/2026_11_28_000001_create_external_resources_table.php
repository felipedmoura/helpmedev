<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('external_resources', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('slug', 100)->unique();
            $table->string('kind', 32)->index();
            $table->string('name', 120);
            $table->string('url', 2048);
            $table->jsonb('description');
            $table->jsonb('tags')->default('[]');
            $table->string('repository_url', 2048)->nullable();
            $table->string('license', 64)->nullable();
            $table->boolean('featured')->default(false);
            $table->timestamps();

            $table->index(['featured', 'name']);
        });

        // Tag filters use jsonb containment (@>), which this index serves.
        DB::statement('CREATE INDEX external_resources_tags_gin ON external_resources USING gin (tags jsonb_path_ops)');
    }

    public function down(): void
    {
        Schema::dropIfExists('external_resources');
    }
};
