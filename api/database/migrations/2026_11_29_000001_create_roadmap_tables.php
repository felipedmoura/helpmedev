<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roadmap_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('slug', 100)->unique();
            $table->string('status', 16)->index();
            $table->jsonb('title');
            $table->jsonb('summary');
            $table->jsonb('tags')->default('[]');
            $table->string('issue_url', 2048)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->date('shipped_on')->nullable();
            $table->timestamps();
        });

        // One row per anonymous voter: only a keyed hash of the browser's random id is stored (ADR 0020).
        Schema::create('roadmap_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('roadmap_item_id')->constrained('roadmap_items')->cascadeOnDelete();
            $table->char('voter_hash', 64);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['roadmap_item_id', 'voter_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('roadmap_votes');
        Schema::dropIfExists('roadmap_items');
    }
};
