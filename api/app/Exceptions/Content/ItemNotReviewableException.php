<?php

namespace App\Exceptions\Content;

use RuntimeException;

/**
 * Review is for the exceptional cases: an item that is public, archived or failed is not something to decide on.
 */
final class ItemNotReviewableException extends RuntimeException {}
