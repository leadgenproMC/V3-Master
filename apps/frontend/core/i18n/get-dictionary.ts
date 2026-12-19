import type {
  Locale,
} from "./config";

export interface HowItWorksDictionary {
  title: string;
  subtitle: string;
  overviewEyebrow: string;
  overviewHeading: string;
  overviewBody: string;
  domainsHeading: string;
  domainsIntro: string;
  aiBadge: string;
  domains: {
    id: string;
    name: string;
    responsibility: string;
    description: string;
  }[];
  architectureHeading: string;
  architectureRule: string;
  architectureBody: string;
  privacyHeading: string;
  privacyBody: string;
  privacyPrinciples: {
    title: string;
    description: string;
  }[];
  aiHeading: string;
  aiBody: string;
  aiControl: string;
  closingTitle: string;
  closingBody: string;
  button: string;
}

const dictionaries: Record<
  Locale,
  () => Promise<any>
> = {


  es: () =>
    import("./dictionaries/es.json")
      .then(
        module => module.default
      ),


  en: () =>
    import("./dictionaries/en.json")
      .then(
        module => module.default
      ),

  it: () =>
    import("./dictionaries/it.json")
      .then(
        module => module.default
      ),


};


export async function getDictionary(
  locale: Locale
) {


  const dictionary =
    dictionaries[locale];


  if (!dictionary) {

    throw new Error(
      `DICTIONARY_NOT_FOUND: ${locale}`
    );


  }


  return dictionary();

}
