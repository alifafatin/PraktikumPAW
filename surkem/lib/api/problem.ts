type ProblemOptions = {
  status: number;
  title: string;
  detail: string;
  instance: string;
};

export function problem({
  status,
  title,
  detail,
  instance,
}: ProblemOptions): Response {
  return Response.json(
    {
      type: "about:blank",
      title,
      status,
      detail,
      instance,
    },
    {
      status,
      headers: { "Content-Type": "application/problem+json" },
    }
  );
}
