import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useLogin, getGetMeQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { errorKeyFromMutation } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const loginSchema = z.object({
  loginId: z.string().min(1),
  password: z.string().min(1),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function Login() {
  const t = useT();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const loginMutation = useLogin();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { loginId: "", password: "" },
  });

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(
      { data: values },
      {
        onSuccess: (data: any) => {
          queryClient.setQueryData(getGetMeQueryKey(), data);
          setLocation(data?.role === "Employee" ? "/portal" : "/");
        },
        onError: (error) => {
          toast({
            title: t("toast.loginFailed"),
            description: t(errorKeyFromMutation(error)),
            variant: "destructive",
          });
        },
      }
    );
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Brand Side */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-primary p-12 text-primary-foreground">
        <div>
          <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center text-primary font-bold text-xl mb-6">
            B
          </div>
          <h1 className="text-4xl font-bold mb-4">{t("app.name")}</h1>
          <p className="text-primary-foreground/80 text-lg max-w-md">
            {t("app.tagline")}
          </p>
        </div>
        <div className="text-primary-foreground/60 text-sm">
          &copy; {new Date().getFullYear()} {t("app.copyright")}
        </div>
      </div>

      {/* Form Side */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <Card className="border-none shadow-none bg-transparent">
            <CardHeader className="px-0">
              <CardTitle className="text-2xl font-bold tracking-tight">
                {t("login.title")}
              </CardTitle>
              <CardDescription>
                {t("login.subtitle")}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="loginId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("label.loginId")}</FormLabel>
                        <FormControl>
                          <Input placeholder="admin@balancelab.sa / emp001" {...field} data-testid="input-loginId" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("label.password")}</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="••••••••" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? t("action.signingIn") : t("action.login")}
                  </Button>
                </form>
              </Form>

              <div className="mt-8 p-4 bg-muted rounded-lg text-sm">
                <p className="font-semibold mb-1">{t("label.demoCredentials")}</p>
                <p className="text-muted-foreground">{t("label.email")}: admin@balancelab.sa</p>
                <p className="text-muted-foreground">{t("label.password")}: Admin@12345</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
