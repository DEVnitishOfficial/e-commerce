/** Photos chosen for the home page. All are free to use under the Unsplash licence. */
const photo = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=max&w=2000&q=80`;

export const photos = {
  women: photo("1539109136881-3be0616acf4b"),
  men: photo("1488161628813-04466f872be2"),
  festive: photo("1617627143750-d86bc21e42bb"),
  festiveDetail: photo("1583391733956-3750e0ff4e8b"),
};
