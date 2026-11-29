<?php

namespace App\Services\Mcp\Tools;

use App\Http\Requests\FormRequest;
use Illuminate\Contracts\Container\Container;
use Illuminate\Routing\Redirector;
use Illuminate\Validation\ValidationException;

/**
 * Runs a REST FormRequest (prepareForValidation, rules, attributes, unvalidated-key filtering) on tool arguments,
 * so MCP input goes through exactly the same rules as the HTTP endpoint.
 */
trait ValidatesWithFormRequest
{
    abstract protected function container(): Container;

    /**
     * @template T of FormRequest
     *
     * @param class-string<T> $class
     * @param array<string, mixed> $arguments
     * @return T
     *
     * @throws ValidationException
     */
    protected function validated(string $class, array $arguments): FormRequest
    {
        $form = $class::create('/', 'POST', $arguments);
        $form->setContainer($this->container())->setRedirector($this->container()->make(Redirector::class));
        $form->validateResolved();

        return $form;
    }
}
