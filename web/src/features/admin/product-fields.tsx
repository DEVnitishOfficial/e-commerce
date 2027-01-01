"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Controller, useFieldArray, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { showApiError } from "@/features/account/form-errors";
import { ItemPhoto } from "@/features/bag/item-photo";
import { capitalise } from "@/features/catalog/filters";
import { ApiError } from "@/lib/api/client";
import type { ShopProduct } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import {
  changedInputs,
  emptyProduct,
  isHttps,
  MAX_PHOTOS,
  MAX_SIZES,
  NEW_CATEGORY,
  productSchema,
  readNumber,
  toChanges,
  toForm,
  toNewProduct,
  type ProductForm,
} from "./product-form";
import { useCategories, useProductAction } from "./use-shop-products";

type Checked = ReturnType<typeof productSchema.parse>;
type Form = UseFormReturn<ProductForm, unknown, Checked>;

type ProductFieldsProps = {
  /** The product to change. Without it, the form adds a new one. */
  product?: ShopProduct;
  /** Loads the product again. Undefined when that failed. */
  reload?: () => Promise<ShopProduct | undefined>;
  onSaved?: (product: ShopProduct) => void;
};

/** Everything about a product, with one button to save it that is always in reach. */
export function ProductFields({ product, reload, onSaved }: ProductFieldsProps) {
  const act = useProductAction();
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const form: Form = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: product ? toForm(product) : emptyProduct,
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  // A sale or a colleague can change the product while it is open. Without own changes, simply follow.
  // "isDirty" can be wrong for a moment when the page was hidden, so the inputs themselves are compared.
  const { getValues, reset } = form;
  const seen = useRef(product && toForm(product));
  useEffect(() => {
    if (!product || !seen.current) return;
    const latest = toForm(product);
    // A reset ignores what is typed at that very moment, so it only happens when there is something new.
    if (!changedInputs(seen.current, latest).length) return;
    if (changedInputs(seen.current, getValues()).length) return;
    seen.current = latest;
    reset(latest);
  }, [product, getValues, reset]);
  const startAgainFrom = (fresh: ShopProduct) => {
    seen.current = toForm(fresh);
    reset(seen.current);
  };

  // The browser asks before a tab with unsaved changes is closed.
  useEffect(() => {
    if (!isDirty) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [isDirty]);

  // Next.js keeps this page in memory after leaving it. What was typed stays, but old messages do not.
  useEffect(
    () => () => {
      setNote("");
      setProblem("");
    },
    [],
  );

  /** Something was sold in the meantime: shows the new stock, and keeps every other change. */
  const takeNewStock = async (before: ProductForm, typed: ProductForm) => {
    const fresh = await reload?.();
    if (!fresh) {
      setProblem("The stock changed in the meantime, and we could not load it. Please try again.");
      return;
    }
    startAgainFrom(fresh);
    for (const input of changedInputs(before, typed)) {
      if (input !== "sizes") form.setValue(input, typed[input], { shouldDirty: true });
    }
    setProblem(
      "Nothing is saved yet. The stock changed while you were editing, for example because of an order. The sizes now show the new numbers. Please check them and save again.",
    );
  };

  const clear = () => {
    setNote("");
    setProblem("");
  };
  const save = async (checked: Checked) => {
    clear();
    const typed = structuredClone(form.getValues());
    const before = seen.current ?? emptyProduct;
    try {
      if (!product) {
        const { product: added } = await act.mutateAsync({
          name: "create",
          body: toNewProduct(checked),
        });
        form.reset(emptyProduct);
        onSaved?.(added);
        return;
      }
      const body = toChanges(before, typed, checked);
      if (!body) {
        setNote("Nothing has changed.");
        return;
      }
      const { product: saved, isInShop } = await act.mutateAsync({
        name: "edit",
        id: product._id,
        body,
      });
      startAgainFrom(saved);
      setNote(isInShop ? "Saved." : "Saved. The shop shows it in a few minutes.");
      onSaved?.(saved);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) await takeNewStock(before, typed);
      else showApiError(form, error);
    }
  };

  const hasMistakes = Object.keys(errors).some((input) => input !== "root");
  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => void form.handleSubmit(save, clear)(event)}
      aria-label={product ? "Edit the product" : "New product"}
      // The bar at the bottom must not cover the input that has the focus.
      className="space-y-3 lg:space-y-4 [&_:is(input,select,textarea,button)]:scroll-mb-40"
    >
      <fieldset
        disabled={isSubmitting}
        className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-4"
      >
        <div className="space-y-3 lg:space-y-4">
          <Part title="About">
            <Field
              label="Name"
              required
              autoComplete="off"
              error={errors.title?.message}
              {...form.register("title")}
            />
            <TextAreaField
              label="Description"
              required
              rows={6}
              hint="Fabric, fit and care. Customers read this before they buy."
              error={errors.description?.message}
              {...form.register("description")}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Brand"
                required
                autoComplete="off"
                error={errors.brand?.message}
                {...form.register("brand")}
              />
              <Field
                label="Colour"
                required
                autoComplete="off"
                hint="Such as Light Blue. The filter shows it under Blue."
                error={errors.color?.message}
                {...form.register("color")}
              />
            </div>
          </Part>
          <CategoryPart form={form} product={product} />
        </div>
        <div className="space-y-3 lg:space-y-4">
          <PricePart form={form} />
          <SizesPart form={form} />
          <PhotosPart form={form} />
        </div>
      </fieldset>
      <div className="sticky bottom-0 z-10 space-y-3 rounded-t-md border-t border-line bg-white p-4 shadow-float">
        <FormAlert>
          {errors.root?.message ?? (hasMistakes ? "Please correct the marked fields." : problem)}
        </FormAlert>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button type="submit" loading={isSubmitting}>
            {product ? "Save changes" : "Add to the shop"}
          </Button>
          {product && isDirty && !isSubmitting && (
            <Button
              variant="quiet"
              className="px-3"
              onClick={() => {
                startAgainFrom(product);
                setProblem("");
              }}
            >
              Undo changes
            </Button>
          )}
          <p role="status" className="type-small font-semibold text-leaf">
            {!isDirty && note}
          </p>
        </div>
      </div>
    </form>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-5 panel">
      <h2 id={id} className="type-h3">
        {title}
      </h2>
      {children}
    </section>
  );
}

type PartProps = { form: Form };

const pathLabel = (path: string) =>
  path
    .split("/")
    .map((part) => capitalise(part.replaceAll("-", " ")))
    .join(", ");

function CategoryPart({ form, product }: PartProps & { product?: ShopProduct }) {
  const { data: menu, isError, isFetching, refetch } = useCategories();
  const chosen = useWatch({ control: form.control, name: "category" });
  const { errors } = form.formState;

  const groups = (menu ?? []).flatMap((department) =>
    department.children.map((group) => ({
      path: group.path,
      label: `${department.name}, ${group.name}`,
      types: group.children,
    })),
  );
  // The menu leaves out categories without products, and this may be the only product, but hidden.
  const own = product?.category.path;
  const isInMenu = groups.some(({ types }) => types.some(({ path }) => path === own));

  return (
    <Part title="Category">
      {/* The options can arrive after the form. A select that React controls keeps its choice then. */}
      <Controller
        control={form.control}
        name="category"
        render={({ field }) => (
          <SelectField
            label="Where customers find it"
            required
            error={errors.category?.message}
            {...field}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {own && !isInMenu && <option value={own}>{pathLabel(own)}</option>}
            {groups.map(({ path, label, types }) => (
              <optgroup key={path} label={label}>
                {types.map(({ path, name }) => (
                  <option key={path} value={path}>
                    {name}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={NEW_CATEGORY}>A new category</option>
          </SelectField>
        )}
      />
      {isError && (
        <div className="flex flex-wrap items-center gap-4">
          <p className="type-small font-medium text-madder">We could not load the categories.</p>
          <Button size="sm" variant="secondary" loading={isFetching} onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}
      {chosen === NEW_CATEGORY && (
        <>
          <p className="text-ink-soft">
            The new category appears in the shop&apos;s menu. Use an existing name where one fits,
            so the menu stays short.
          </p>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label="Department"
              required
              autoComplete="off"
              placeholder="Women"
              error={errors.department?.message}
              {...form.register("department")}
            />
            <Field
              label="Group"
              required
              autoComplete="off"
              placeholder="Clothing"
              error={errors.group?.message}
              {...form.register("group")}
            />
            <Field
              label="Type"
              required
              autoComplete="off"
              placeholder="Skirts"
              error={errors.type?.message}
              {...form.register("type")}
            />
          </div>
        </>
      )}
    </Part>
  );
}

function PricePart({ form }: PartProps) {
  const [price, salePrice] = useWatch({ control: form.control, name: ["price", "salePrice"] });
  const { errors } = form.formState;
  const full = readNumber(price);
  const sale = readNumber(salePrice);
  const isDiscount = full !== undefined && sale !== undefined && sale >= 1 && sale < full;

  return (
    <Part title="Price">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Price in rupees"
          required
          inputMode="numeric"
          autoComplete="off"
          error={errors.price?.message}
          {...form.register("price")}
        />
        <Field
          label="Sale price"
          inputMode="numeric"
          autoComplete="off"
          hint="Leave this empty when there is no discount."
          error={errors.salePrice?.message}
          {...form.register("salePrice")}
        />
      </div>
      {isDiscount && (
        <p className="type-small">
          Customers pay {formatPrice(sale)} and see {Math.floor(((full - sale) * 100) / full)}% off.
        </p>
      )}
    </Part>
  );
}

const letterSizes = ["S", "M", "L", "XL"];

function SizesPart({ form }: PartProps) {
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "sizes",
  });
  const { errors, isDirty } = form.formState;
  const isUntouched = !isDirty && fields.length === 1 && !fields[0]?.name;

  return (
    <Part title="Sizes and stock">
      <ul className="space-y-4">
        {fields.map(({ id }, index) => (
          <li key={id} className="flex gap-3">
            <Field
              label="Size"
              required
              autoComplete="off"
              className="min-w-0 flex-1"
              error={errors.sizes?.[index]?.name?.message}
              {...form.register(`sizes.${index}.name`)}
            />
            <Field
              label="In stock"
              required
              inputMode="numeric"
              autoComplete="off"
              className="min-w-0 flex-1"
              error={errors.sizes?.[index]?.quantity?.message}
              {...form.register(`sizes.${index}.quantity`)}
            />
            <RemoveButton
              label={`Remove size ${index + 1}`}
              disabled={fields.length === 1}
              onClick={() => {
                remove(index);
                form.setFocus(`sizes.${Math.max(index - 1, 0)}.name`);
              }}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          disabled={fields.length >= MAX_SIZES}
          onClick={() => append({ name: "", quantity: "" })}
        >
          <Plus aria-hidden />
          Add size
        </Button>
        {isUntouched && (
          <>
            <Button
              variant="quiet"
              className="px-3"
              onClick={() => {
                replace(letterSizes.map((name) => ({ name, quantity: "" })));
                form.setFocus("sizes.0.quantity");
              }}
            >
              Use S, M, L and XL
            </Button>
            <Button
              variant="quiet"
              className="px-3"
              onClick={() => {
                replace([{ name: "ONE SIZE", quantity: "" }]);
                form.setFocus("sizes.0.quantity");
              }}
            >
              Only one size
            </Button>
          </>
        )}
      </div>
    </Part>
  );
}

function PhotosPart({ form }: PartProps) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: "photos" });
  const photos = useWatch({ control: form.control, name: "photos" });
  const { errors } = form.formState;

  return (
    <Part title="Photos">
      <p className="-mt-3 text-ink-soft">
        Links to photos on the internet. The first one is the main photo. Portrait photos in 4:5
        look best.
      </p>
      <ul className="space-y-4">
        {fields.map(({ id }, index) => {
          const url = photos[index]?.url.trim() ?? "";
          return (
            <li key={id} className="flex gap-3">
              <ItemPhoto src={isHttps(url) ? url : undefined} className="w-16 self-start" />
              <div className="min-w-0 flex-1">
                <Field
                  label={index ? `Photo ${index + 1}` : "Main photo"}
                  type="url"
                  required
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://"
                  error={errors.photos?.[index]?.url?.message}
                  {...form.register(`photos.${index}.url`)}
                />
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      move(index, 0);
                      form.setFocus("photos.0.url");
                    }}
                    className="min-h-11 type-small link-stitch"
                  >
                    Make this the main photo
                  </button>
                )}
              </div>
              <RemoveButton
                label={index ? `Remove photo ${index + 1}` : "Remove the main photo"}
                disabled={fields.length === 1}
                onClick={() => {
                  remove(index);
                  form.setFocus(`photos.${Math.max(index - 1, 0)}.url`);
                }}
              />
            </li>
          );
        })}
      </ul>
      <Button
        variant="secondary"
        disabled={fields.length >= MAX_PHOTOS}
        onClick={() => append({ url: "" })}
      >
        <Plus aria-hidden />
        Add photo
      </Button>
    </Part>
  );
}

type RemoveButtonProps = { label: string; disabled: boolean; onClick: () => void };

/** Stands beside an input, below the line of its label. */
const RemoveButton = ({ label, ...props }: RemoveButtonProps) => (
  <Button variant="quiet" size="icon" aria-label={label} className="mt-7" {...props}>
    <X aria-hidden />
  </Button>
);
