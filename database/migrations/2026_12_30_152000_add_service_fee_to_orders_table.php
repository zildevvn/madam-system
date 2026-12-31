<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('service_fee_enabled')->default(true)->after('requires_vat');
            $table->decimal('service_fee_amount', 15, 2)->default(0)->after('service_fee_enabled');
        });

        // Preserve historical completed/cancelled orders with 0 service fee
        DB::table('orders')
            ->whereIn('status', ['completed', 'cancelled'])
            ->update([
                'service_fee_enabled' => false,
                'service_fee_amount' => 0,
            ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['service_fee_enabled', 'service_fee_amount']);
        });
    }
};
