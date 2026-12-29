import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SmartImage } from "@/components/ui/smart-image";
import { routes } from "@/lib/routes";
import { photos } from "./photos";

export function Festive() {
  return (
    <section className="bg-marigold-wash">
      <div className="grid lg:grid-cols-2">
        <div className="relative min-h-[26rem] sm:min-h-[36rem] lg:min-h-[44rem]">
          <SmartImage
            src={photos.festive}
            alt="A coral silk saree with a gold border"
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-[50%_25%]"
          />
        </div>
        <div className="flex flex-col justify-between gap-12 px-[clamp(1rem,4vw,3rem)] py-12 lg:py-16">
          <div>
            <h2 className="type-display">Silk, zari and a very long wedding season</h2>
            <p className="mt-5 max-w-md type-lead">
              Sarees and anarkalis with woven borders and hand-tied dots, made to be worn again and
              again.
            </p>
            <Button asChild size="lg" className="mt-8">
              <Link href={routes.products({ category: "women/ethnic-wear" })}>
                Shop ethnic wear
              </Link>
            </Button>
          </div>
          <div className="relative aspect-5/4 w-2/3 max-w-sm self-end overflow-hidden rounded-md max-lg:hidden">
            <SmartImage
              src={photos.festiveDetail}
              alt="A mint green anarkali with a sheer dupatta"
              sizes="25vw"
              className="object-[50%_55%]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
